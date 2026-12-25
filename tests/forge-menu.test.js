import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GEAR } from '../src/data/catalog.js';
import { madeAtForge } from '../src/data/bowyer.js';
import { forgeGridIndex } from '../src/ui/forge.js';

const src = readFileSync(new URL('../src/ui/forge.js', import.meta.url), 'utf8');
// Short and long bows are made at the Fletching menu and cloth and fur at the Weaving menu; everything else forgeable is at the forge.
const forgeable = GEAR.filter((g) => !g.found && Object.keys(g.recipe || {}).length > 0 && madeAtForge(g));
const listOf = (name) => [...src.match(new RegExp(`const ${name} = \\[(.*)\\];`))[1].matchAll(/\['(\w+)'/g)].map((m) => m[1]);

test('the forge lists every forgeable piece, the quiver included, from one list', () => {
  assert.match(src, /for \(const g of GEAR\) \{[^}]*?if \(!forgeable\(g\) \|\| !madeAtForge\(g\)\) continue;/, 'built straight from every forgeable piece but the bows and the clothes');
  assert.ok(forgeable.some((g) => g.id === 'quiver'), 'the quiver is forgeable');
});

test('every kind of forgeable piece can be picked in the Kind filter', () => {
  const armor = new Set(listOf('ARMOR_TYPES'));
  const weapons = new Set(listOf('WEAPON_TYPES'));
  for (const g of forgeable) {
    if (g.type === 'weapon') assert.ok(weapons.has(g.wtype), `${g.id}: weapon kind ${g.wtype}`);
    else assert.ok(armor.has(g.slot), `${g.id}: armor slot ${g.slot}`);
  }
});

test('a piece shows and can be forged once Smithing reaches its level, whether or not its monster was met', () => {
  assert.doesNotMatch(src, /gearSeen|Undiscovered|unknownDetail/, 'no monster-met gate in the forge');
  assert.match(src, /const visible = \(p\) => \(p\.g\.head \? pr\.level\('smithing'\) >= p\.need : pr\.smithKnown\(p\.g\)\);/);
  const prog = readFileSync(new URL('../src/systems/progress.js', import.meta.url), 'utf8');
  assert.match(prog, /return this\.level\(craftSkillOf\(gear\)\) >= \(gear\.reqSmith \| 0\);/, 'smithKnown is the crafting level alone');
  assert.doesNotMatch(prog.match(/craftLock\(gear\) \{[^]*?\n {2}\}/)[0], /seen/, 'forging is not gated on meeting the monster');
});

test('the forge has search, category, kind, source, monster, show and order filters', () => {
  for (const cls of ['cf-search', 'cf-kind', 'cf-source', 'cf-monster', 'cf-show', 'cf-sort']) assert.ok(new RegExp(`'(cf-filter )?${cls}'`).test(src), cls);
  assert.deepEqual(listOf('CATEGORIES'), ['all', 'armor', 'weapons', 'heads', 'plates', 'upgrade']);
  assert.deepEqual(listOf('SHOWS'), ['can', 'ready', 'new']);
});

test('arrow keys step through the forge grid and stop at the edges', () => {
  assert.equal(forgeGridIndex(0, 10, 4, 'right'), 1);
  assert.equal(forgeGridIndex(0, 10, 4, 'left'), 0);
  assert.equal(forgeGridIndex(1, 10, 4, 'down'), 5);
  assert.equal(forgeGridIndex(5, 10, 4, 'up'), 1);
  assert.equal(forgeGridIndex(9, 10, 4, 'down'), 9);
  assert.equal(forgeGridIndex(-1, 10, 4, 'down'), 0);
  assert.equal(forgeGridIndex(0, 0, 4, 'right'), -1);
});

test('choosing a piece keeps the list scrolled, and filters can be cleared from the bar', () => {
  assert.match(src, /scrollTop/);
  assert.match(src, /el\('div', 'cf-kind'\)/);
  assert.match(src, /button\('Clear'/);
  assert.match(src, /cf-ready/);
});

test('bows are not in the forge: no short or long bow kind, and the list skips them', () => {
  const weapons = listOf('WEAPON_TYPES');
  assert.equal(weapons.includes('shortbow'), false);
  assert.equal(weapons.includes('longbow'), false);
  assert.ok(weapons.includes('crossbow'), 'crossbows stay at the forge');
});
