import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

function guards(name) {
  const at = main.indexOf(`${name} {`);
  assert.ok(at > 0, name);
  assert.match(main.slice(at, at + 240), /player\?\.dead|player\.dead/, `${name} stops while defeated`);
}

test('a fainted hunter cannot spend, equip, loot, drop, or train', () => {
  for (const name of [
    'onHotbar(i)', 'chooseClass(id)', 'learnSkill(id)', 'trainSkill(id)', 'raiseAttr(id)',
    'raiseWeapon(id)', 'wearPiece(id)', 'respecSkills()', 'tamePet(id)', 'takeFromBody(c, which)',
    'dropBagItem(spec)', 'dropToWorld(spec)', 'finishQuestTalk(choiceId)', 'openCarve()',
  ]) guards(name);
});

test('crafting and enchanting do not start while defeated', () => {
  const catalog = fs.readFileSync(new URL('../src/ui/catalog.js', import.meta.url), 'utf8');
  const forge = fs.readFileSync(new URL('../src/ui/forge.js', import.meta.url), 'utf8');
  const fletch = fs.readFileSync(new URL('../src/ui/fletching.js', import.meta.url), 'utf8');
  const smith = fs.readFileSync(new URL('../src/ui/smithy.js', import.meta.url), 'utf8');
  const enchant = fs.readFileSync(new URL('../src/ui/enchanting.js', import.meta.url), 'utf8');
  assert.match(catalog, /queueSmithing\(container, label, count, units, buttons, processOne, onDone\) \{\s*if \(this\.game\.player\?\.dead/);
  assert.match(forge, /const runQueue = \(container, label, count, units, buttons, processOne, onDone\) => \{\s*if \(game\.player\?\.dead\) return;/);
  assert.match(fletch, /if \(game\.player\?\.dead \|\| cancelQueue\) return;/);
  assert.match(smith, /if \(game\.player\?\.dead \|\| game\.stationJob\) return;/);
  assert.match(enchant, /You cannot enchant while defeated/);
  assert.match(enchant, /You cannot disenchant while defeated/);
  assert.match(enchant, /game\.progress\.disenchant\(gear\.id\)/);
});
