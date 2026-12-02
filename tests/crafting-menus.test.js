import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { armorPieces, weapons } from '../src/data/catalog.js';
import { METALS } from '../src/data/metals.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('the blacksmith menu is Armor and Weapons tabs with an icon per kind of piece', () => {
  const forge = src('../src/ui/forge.js');
  assert.match(forge, /\['armor', 'Armor'/);
  assert.match(forge, /\['weapons', 'Weapons'/);
  for (const t of ['helm', 'chest', 'arms', 'legs', 'boots', 'shield']) assert.match(forge, new RegExp(`\\['${t}',`));
  for (const t of ['onesword', 'twosword', 'hammer', 'twohammer', 'spear', 'heads']) assert.match(forge, new RegExp(`\\['${t}',`));
  assert.match(forge, /spinViewer/, 'the chosen piece turns in 3D');
  assert.match(src('../src/ui/hud.js'), /mountForge\(body, game\)/, 'the Forge panel opens the new menu');
});

test('every smithable kind of piece has a version for every metal', () => {
  for (const slot of ['helm', 'chest', 'arms', 'legs', 'boots', 'shield']) {
    for (const m of METALS) assert.ok(armorPieces(m.setId).some((g) => g.slot === slot), `${m.name} ${slot}`);
  }
  const smith = weapons('smith');
  for (const type of ['onesword', 'twosword', 'hammer', 'twohammer', 'spear']) {
    const list = smith.filter((g) => g.wtype === type);
    assert.equal(list.length, METALS.length, `${type} has one per metal`);
  }
});

test('fletching and smithing menus show 3D renders of what they make', () => {
  const fl = src('../src/ui/fletching.js');
  assert.match(fl, /spinViewer/);
  assert.match(fl, /for \(const m of METALS\)/);
  const sm = src('../src/ui/smithy.js');
  assert.match(sm, /goodChip\(rec\.out/);
  assert.match(sm, /goodChip\(id, \{ need, have/);
});
