import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { FISH, GOODS, burntGoodId } from '../src/data/gathering.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('the Cooking window lists every catch that cooks, each with a cooked and a burnt good', async () => {
  // cooking.js pulls in the 3D catalog, so read its list from the same rule rather than importing the UI.
  const cookable = Object.values(FISH).filter((f) => f.cooked && GOODS[f.cooked]);
  assert.ok(cookable.length >= 8);
  for (const f of cookable) {
    assert.ok(GOODS[f.id], `${f.id} is a bag good`);
    assert.ok(GOODS[burntGoodId(f.id)], `${f.id} has a burnt good`);
  }
  assert.match(src('../src/ui/cooking.js'), /export const COOKABLE = Object\.values\(FISH\)\.filter\(\(f\) => f\.cooked && GOODS\[f\.cooked\]\)/);
});

test('the Cooking window opens from a lit campfire, the Skill Tree tile and Game.openCooking', () => {
  const gather = src('../src/systems/gather.js');
  assert.match(gather, /if \(kind === 'fire'\) return \{ kind, fire: n,/);
  assert.match(gather, /t\.kind === 'fire'\) return 'Campfire<small>F · cook<\/small>'/);
  assert.match(gather, /if \(t\.kind === 'fire'\) \{\s*g\.openCooking\?\.\(\);\s*return true;/);
  const stats = src('../src/ui/stats.js');
  assert.match(stats, /if \(id === 'cooking'\) \{[\s\S]{0,200}game\.hud\.openPanel\('cooking', game\)/);
  const hud = src('../src/ui/hud.js');
  assert.match(hud, /name === 'cooking'[\s\S]{0,200}mountCooking\(body, game\)/);
  assert.match(hud, /name === 'fletching' \|\| name === 'cooking'/, 'a wide window like the Smithy');
  assert.match(src('../src/main.js'), /openCooking\(\) \{[\s\S]{0,200}this\.hud\.openPanel\('cooking', this\)/);
});

test('Cook 1 stops after one fish; Cook all runs until the catch runs out', () => {
  const gather = src('../src/systems/gather.js');
  assert.match(gather, /cook\(id, count = Infinity\) \{/);
  assert.match(gather, /left: Math\.max\(1, count\),/);
  assert.match(gather, /s\.left -= 1;/);
  assert.match(gather, /if \(g\.progress\.good\(s\.raw\) < 1 \|\| s\.left <= 0\) this\.cancel\(true\);/);
  const ui = src('../src/ui/cooking.js');
  assert.match(ui, /start\(fish, 1\)/);
  assert.match(ui, /start\(fish, have\)/);
  // The bag's Cook still cooks the whole stack.
  assert.match(src('../src/ui/bag.js'), /game\.cookFish\(id\)/);
});

test('the Cooking window shares the Smithy layout, so its phone rules apply', () => {
  const ui = src('../src/ui/cooking.js');
  assert.match(ui, /el\('div', 'cf cf-smelt cf-cook'\)/);
  assert.match(ui, /el\('div', 'cf-detail cf-smelt-detail'\)/);
  assert.match(src('../src/style.css'), /body\.touch \.panel-card :is\(\.cf-smelt, \.cf-fletch\)/);
});
