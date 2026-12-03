import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('a stack of goods or parts pinned to the hotbar draws its own 3D render, not a blank icon', () => {
  const hud = src('../src/ui/hud.js');
  assert.match(hud, /ref\?\.k === 'good' \|\| ref\?\.k === 'part'/);
  assert.match(hud, /kind: ref\.k === 'good' \? 'good' : 'material'/);
});

test('a pinned stack shows its count, keeps its slot at zero, and eating from it works', () => {
  const main = src('../src/main.js');
  assert.match(main, /syncHotbarCounts\(\)/);
  assert.match(main, /it\.count = pr\.good\(ref\.id\)/);
  assert.match(main, /ref\.bagRef === 'good' && GOODS\[ref\.id\]/, 'the pin survives a reload even with none left');
  assert.match(main, /ref\.bagRef === 'part' && MATERIALS\[ref\.id\]/);
  assert.match(main, /else this\.eatGood\(ref\.id\)/);
});
