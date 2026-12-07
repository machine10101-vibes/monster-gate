import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GEAR } from '../src/data/catalog.js';

const src = readFileSync(new URL('../src/ui/forge.js', import.meta.url), 'utf8');
const forgeable = GEAR.filter((g) => !g.found && Object.keys(g.recipe || {}).length > 0);
const listOf = (name) => [...src.match(new RegExp(`const ${name} = \\[(.*)\\];`))[1].matchAll(/\['(\w+)'/g)].map((m) => m[1]);

test('the forge lists every forgeable piece, the quiver included, from one list', () => {
  assert.match(src, /for \(const g of GEAR\) \{\s*if \(!forgeable\(g\)\) continue;/, 'built straight from every forgeable piece');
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
  assert.match(prog, /return this\.level\('smithing'\) >= \(gear\.reqSmith \| 0\);/, 'smithKnown is the Smithing level alone');
  assert.doesNotMatch(prog.match(/craftLock\(gear\) \{[^]*?\n {2}\}/)[0], /seen/, 'forging is not gated on meeting the monster');
});

test('the forge has search, category, kind, source, monster, show and order filters', () => {
  for (const cls of ['cf-search', 'cf-kind', 'cf-source', 'cf-monster', 'cf-show', 'cf-sort']) assert.ok(new RegExp(`'(cf-filter )?${cls}'`).test(src), cls);
  assert.deepEqual(listOf('CATEGORIES'), ['all', 'armor', 'weapons', 'heads']);
  assert.deepEqual(listOf('SHOWS'), ['can', 'ready', 'new']);
});
