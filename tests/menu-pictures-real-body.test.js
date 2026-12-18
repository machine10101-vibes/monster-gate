import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const catalog = read('src/ui/catalog.js');
const player = read('src/entities/player.js');

// Hunters wear armor on the realistic body (#561, hunterReal.js), in a class outfit. Every menu picture (forge,
// bag, vault, character sheet, inspect, trade, loot, codex, portraits) is drawn by buildSubject in catalog.js, so
// it must build the same body, or the menus show the old block body and armor that is not what the hunter wears.

test('the hunter in the world wears the realistic body in a class outfit', () => {
  assert.match(player, /buildHumanoid\(\{ \.\.\.\(this\.lookOpts \|\| \{\}\), armor: look \|\| \{\}, hd: true, style, kit \}\)/);
  assert.match(player, /const style = 'real';/);
});

test('every humanoid a menu picture builds is the realistic, HD body', () => {
  const calls = catalog.match(/buildHumanoid\(\{[^\n]*\}\)/g) || [];
  assert.equal(calls.length, 4, 'armor piece, portrait, hunter and full set');
  for (const call of calls) {
    assert.match(call, /style: 'real'/, call);
    assert.match(call, /hd: true/, call);
    assert.match(call, /kit: kitOf(Set)?\(/, call);
  }
});

test('a lone piece is shown as its own class wears it, and hunters in their own class and face', () => {
  assert.match(catalog, /const TIER_KIT = \{ metal: 'warrior', leather: 'ranger', cloth: 'mage' \};/);
  assert.match(read('src/ui/gear.js'), /kind: 'hunter', look: game\.player\?\.lookOpts, kit: game\.progress\?\.classId/);
  assert.match(read('src/ui/inspect.js'), /kind: 'hunter', look: seen/);
  assert.match(read('src/ui/hud.js'), /paintHunterPortrait\(this\.el\.hunterPortrait, name, player\.lookOpts \|\| \{\}, player\.armorWorn, kit\)/);
  assert.match(read('src/ui/hunterPortrait.js'), /kind: 'portrait', id: JSON\.stringify\(\[look, armor\?\.helm, armor\?\.chest, kit\]\), look, armor, kit/);
});
